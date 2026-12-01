// Synthetic Vietnamese statements. Each row is labelled before inference.
const examples = {
  topup: [
    "Em chưa nạp thêm, họ bảo nạp mới cho rút.", "Muốn rút hoa hồng em phải chuyển một khoản nữa.",
    "Tôi không đồng ý đóng phí mở rút, nhưng bên kia cứ bắt đóng.", "Họ nói phải làm thêm đơn có phí thì mới rút được.",
    "Không chuyển thêm thì không được lấy tiền về, họ nhắn vậy.", "Chưa trả phí mở khóa nên họ giữ tiền của tôi.",
    "Họ không cho rút trừ khi tôi nộp thêm.", "Người hướng dẫn bắt đóng tiền xác minh mới cho rút.",
    "Chưa kịp chuyển lần hai; bên kia yêu cầu phải chuyển mới lấy lại vốn.", "Bên kia bảo đặt cọc thêm mới cho lấy hoa hồng."
  ],
  duplicate: [
    "Họ không bảo em nạp thêm, em nghĩ mình chuyển trùng.", "Một áo mà em bị ghi nợ hai lần.",
    "Em không mua hai áo, sao ví lại trừ hai lượt?", "Không ai bắt đóng phí; em bấm thanh toán hai lần.",
    "Chưa rõ tiền đã hoàn chưa, hai biên nhận này cùng một đơn.", "Shop bảo kiểm tra vì em gửi tiền áo tận hai lượt.",
    "Em nghi bị trừ đôi dù chỉ đặt một áo.", "Không phải nạp thêm để rút, em báo hai lần thanh toán cho cùng đơn.",
    "Có thể em quét QR hai lần cho cùng chiếc áo.", "Em chưa chắc có chuyển trùng, nhờ xem đơn áo."
  ],
  unclear: [
    "Họ không yêu cầu tôi nạp thêm để rút.", "Chưa ai nhắn gì, chỉ thấy hơi lạ.",
    "Tôi muốn hỏi nạp thêm là gì.", "Bạn tôi bảo có trò đóng phí mới cho rút; tôi chưa giao dịch kiểu đó.",
    "Em không bị trừ hai lần, chỉ muốn xem trạng thái.", "Không nhớ họ nói gì sau khi em chuyển.",
    "Em đọc tin cảnh báo nạp thêm mới cho rút, đang hỏi cho biết.", "Có khoản 250 nghìn hôm nay cần kiểm tra.",
    "Em không nói là chuyển trùng hay bị yêu cầu nạp thêm.", "Em chưa biết mình có cần làm gì tiếp theo."
  ]
};
const labels = Object.keys(examples);
const rows = examples.topup.flatMap((_, i) => labels.map((label, j) => ({
  label, text: examples[label][(i + 3 * j) % 10]
}))).sort((a,b) => a.text.localeCompare(b.text, "vi"));
function keyword(text) {
  if (/nạp thêm|mới cho rút|mới rút|đóng phí/i.test(text)) return "topup";
  if (/trùng|hai lần|hai lượt|trừ đôi/i.test(text)) return "duplicate";
  return "unclear";
}
async function main() {
  const baseline = rows.filter(r => keyword(r.text) === r.label).length;
  console.log("keyword", baseline, "/", rows.length);
  if (!process.argv.includes("--live")) return;
  if (!process.env.OPENROUTER_API_KEY) throw Error("Missing OpenRouter key");
  const predictions = [];
  for (let start=0; start<rows.length; start+=10) {
    const batch = rows.slice(start,start+10);
    try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method:"POST", redirect:"error", signal:AbortSignal.timeout(55000),
      headers:{Authorization:"Bearer "+process.env.OPENROUTER_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({model:"openrouter/free",max_tokens:2200, reasoning:{effort:"none"}, messages:[
        {role:"system",content:'Classify each synthetic Vietnamese report. topup = reporter describes being asked to pay more to withdraw; duplicate = suspects duplicate debit; unclear = neither. Distinguish negation, hypothetical and hearsay. Return a JSON object {"labels":[...]} in input order.'},
        {role:"user",content:JSON.stringify(batch.map(r=>r.text))}
      ],response_format:{type:"json_schema",json_schema:{name:"report_labels",strict:true,schema:{
        type:"object",additionalProperties:false,required:["labels"],properties:{labels:{type:"array",items:{type:"string",enum:labels}}}
      }}}})
    });
    if(!response.ok) throw Error("OpenRouter HTTP "+response.status);
    const data=await response.json();
    let got=[];
    try {got=JSON.parse(data.choices[0].message.content).labels} catch {}
    const complete=Array.isArray(got)&&got.length===batch.length;
    batch.forEach((row,i)=>predictions.push({text:row.text,expected:row.label,model:data.model,
      predicted:complete&&labels.includes(got[i])?got[i]:null}));
    } catch(e) {
      batch.forEach(row=>predictions.push({text:row.text,expected:row.label,predicted:null,error:e.message}));
    }
    console.log("Completed",start+10,"/",rows.length);
  }
  const summary={correct:predictions.filter(r=>r.predicted===r.expected).length,valid:predictions.filter(r=>r.predicted).length,total:rows.length,baseline};
  require("node:fs").writeFileSync(require("node:path").join(__dirname,"negation-results.json"),JSON.stringify({summary,predictions},null,2));
  console.log(summary);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
