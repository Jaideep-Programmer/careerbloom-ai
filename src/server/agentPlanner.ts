/** Pure, offline planning helpers. No credentials or external services. */
export type PlanLanguage = 'en' | 'hi' | 'te';
const words: Record<string, number> = { one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, eleven:11, twelve:12, fourteen:14, half:0.5 };
const amount = '(\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|half)';
const num = (s: string) => words[s.toLowerCase()] ?? Number(s);
export function extractPlanConstraints(message: string, profile: {weeklyHours:number; zeroBudgetMode:boolean; budgetInr:number}) {
  const text = message.toLowerCase();
  const daysMatch = text.match(new RegExp(`${amount}\\s*[- ]?\\s*days?\\b`));
  const dailyMatch = text.match(new RegExp(`${amount}\\s*[- ]?\\s*(hours?|hrs?|minutes?|mins?)\\s*(?:per\\s*day|a\\s*day|/\\s*day|daily|each\\s*day)`));
  const weeklyMatch = text.match(new RegExp(`${amount}\\s*[- ]?\\s*(hours?|hrs?|minutes?|mins?)\\s*(?:per\\s*week|a\\s*week|/\\s*week|weekly|each\\s*week)`));
  const days = Math.min(14, Math.max(1, Math.floor(daysMatch ? num(daysMatch[1]) : 7)));
  const convert = (m: RegExpMatchArray) => num(m[1]) * (/^(min)/.test(m[2]) ? 1 : 60);
  const weeklyMinutes = weeklyMatch ? convert(weeklyMatch) : dailyMatch ? convert(dailyMatch)*7 : profile.weeklyHours*60;
  const dailyMinutes = Math.max(0, Math.floor(Math.min(240, dailyMatch ? convert(dailyMatch) : weeklyMinutes/7, weeklyMatch ? weeklyMinutes/7 : Infinity)));
  const zeroBudget = /zero[ -]budget|no budget|free (?:tools|resources|only)|(?:₹|rs\.?\s*)0\b|cannot (?:pay|afford)/i.test(text) || profile.zeroBudgetMode || profile.budgetInr === 0;
  return {days, dailyMinutes, weeklyMinutes: Math.floor(weeklyMinutes), zeroBudget, explicitSchedule: !!(daysMatch || dailyMatch || weeklyMatch), isPlan: /roadmap|schedule|study plan|action plan|learning plan|weekly plan|day plan|sprint/i.test(text)};
}
const tasks = {
  python: ['Review HTML/CSS and build a simple accessible page','Practice JavaScript events and validate a form','Build a small Python Flask route','Return JSON from a REST endpoint and handle errors','Connect a local SQLite database using SQL parameters','Connect the form to the API and test valid and invalid inputs','Write a README, run tests, and publish the code on GitHub'],
  js: ['Build a simple accessible HTML/CSS page','Practice JavaScript events and form validation','Create a Node.js route with Express','Return JSON from a REST API and handle errors','Connect a local SQLite database using parameterized queries','Connect the frontend to the API and test edge cases','Document and publish the mini-project source code'],
  data: ['Inspect a small public CSV and identify its columns and missing values','Clean the dataset locally with Python pandas or a spreadsheet','Write SQL queries for filtering, grouping and aggregation','Calculate summary statistics and check unusual values','Create two labeled charts and explain their limitations','Answer a practical question using the cleaned dataset','Document the data source, reproducible analysis and conclusions'],
  cyber: ['Learn Linux permissions using a local practice folder','Explore HTTP and DNS concepts using documentation and your own environment','Review password hashing and authentication concepts with a local demo','Practice input validation in a deliberately vulnerable local training app','Inspect sample logs and identify suspicious patterns','Write a checklist for securing your own demo application','Document the authorized practice scope and defensive lessons'],
  ai: ['Review Python data structures with a small local exercise','Choose a public dataset and inspect features and labels','Create separate training and test sets before preprocessing','Train a simple baseline model locally','Evaluate the model using an appropriate metric and error examples','Check for data leakage and document limitations','Publish a reproducible notebook without private data or API keys'],
  ux: ['Identify a user need and write a clear problem statement','Sketch two alternative user flows on paper','Build a small responsive prototype','Check labels, keyboard navigation and readable contrast','Test the prototype with a consenting user or a self-guided walkthrough','Revise one design issue and explain the change','Document the prototype, feedback and next iteration'],
  foundation: ['List subjects you enjoy and write one example of each interest','Practice one algebra or logic topic using free learning resources','Try a short beginner coding or design exercise','Compare two education paths by subjects, costs and prerequisites','Discuss options with a trusted teacher or guardian and note questions','Complete a tiny project using a skill you enjoyed','Review your evidence and choose one next exploration step'],
  generic: ['Identify one missing foundational skill and complete a small exercise','Practice that skill using a realistic example','Build a small artifact using the skill','Review errors and improve your implementation','Test the artifact with normal and edge-case inputs','Document what you learned and gather evidence','Review progress and choose your next skill gap'],
};
const local = {
 en: {day:'Day', unit:'min', free:'Use free tools and resources only.', time:'Study plan', next:'Start with the first task; record one concrete outcome.', unavailable:'Live AI is unavailable. This is a rule-based plan, not a Gemini response.'},
 hi: {day:'दिन',unit:'मिनट',free:'केवल मुफ्त संसाधन इस्तेमाल करें।',time:'अध्ययन योजना',next:'पहला काम शुरू करें और परिणाम लिखें।',unavailable:'लाइव AI उपलब्ध नहीं है। यह नियम-आधारित योजना है।'},
 te: {day:'రోజు',unit:'నిమిషాలు',free:'ఉచిత వనరులను మాత్రమే ఉపయోగించండి.',time:'అధ్యయన ప్రణాళిక',next:'మొదటి పని ప్రారంభించి ఫలితాన్ని నమోదు చేయండి.',unavailable:'లైవ్ AI అందుబాటులో లేదు. ఇది నియమాల ఆధారిత ప్రణాళిక.'},
};
export function buildBoundedPlan(message:string, language:PlanLanguage, profile:{weeklyHours:number;zeroBudgetMode:boolean;budgetInr:number;selectedCareerId?:string|null;skills?:{name:string}[]}) {
 const c=extractPlanConstraints(message,profile);
 const requested = [
   {pattern:/\b(?:full[ -]?stack|web develop(?:er|ment))\b/i, key:'fullstack'},
   {pattern:/\b(?:data analy(?:st|tics)|analytics engineer|data analysis)\b/i,key:'data'},
   {pattern:/\b(?:cyber[ -]?security|cloud engineer|cloud infrastructure|security analyst)\b/i,key:'cyber'},
   {pattern:/\b(?:machine learning|AI engineer|artificial intelligence|applied AI)\b/i,key:'ai'},
   {pattern:/\b(?:UX|UI design|product design|user experience)\b/i,key:'ux'},
   {pattern:/\b(?:class[ -]?10|STEM foundation|education pathways)\b/i,key:'foundation'},
 ].map(item=>({key:item.key,index:message.search(item.pattern)})).filter(item=>item.index>=0).sort((a,b)=>a.index-b.index)[0]?.key;
 const saved: Record<string,string> = {'fullstack-engineer':'fullstack','data-analytics-engineer':'data','cybersecurity-cloud':'cyber','applied-ai-engineer':'ai','product-ux-technologist':'ux','stem-cs-foundation-track':'foundation'};
 const goal = requested ?? saved[profile.selectedCareerId ?? ''] ?? 'generic';
 const python = /\bpython\b/i.test(message) || profile.skills?.some(s=>/python/i.test(s.name));
 const pool = goal === 'fullstack' ? tasks[python?'python':'js'] : tasks[goal as keyof typeof tasks] ?? tasks.generic;
 const l=local[language];
 const weeklyPlan=Array.from({length:c.dailyMinutes > 0 ? c.days : 0},(_,i)=>`${l.day} ${i+1} (${c.dailyMinutes} ${l.unit}): ${pool[i%pool.length]}${i>=pool.length?' — extend or improve the previous exercise':''}`);
 return {reply:`${l.unavailable}\n${l.time}: ${c.days} × ${c.dailyMinutes} ${l.unit} = ${c.days*c.dailyMinutes} ${l.unit}. ${c.zeroBudget?l.free:''}`.trim(),nextBestAction:c.dailyMinutes > 0 ? l.next : ({en:'No study time is available; choose a realistic time window before starting.',hi:'अभी अध्ययन का समय नहीं है। पहले उपलब्ध समय चुनें।',te:'ప్రస్తుతం చదువుకు సమయం లేదు. ముందుగా అందుబాటులో ఉన్న సమయాన్ని ఎంచుకోండి.'}[language]),weeklyPlan,proposal:null};
}
