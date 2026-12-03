// Run locally: npm run check:gemini. Makes one small API request; never prints the key.
const key=process.env.GEMINI_API_KEY?.trim();
const model=process.env.GEMINI_MODEL?.trim() || 'gemini-flash-latest';
if (!key || key==='MY_GEMINI_API_KEY') { console.error('MISSING_KEY: add GEMINI_API_KEY to the private .env file.'); process.exit(1); }
try {
 const res=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{parts:[{text:'Reply with the single word OK.'}]}]}),signal:AbortSignal.timeout(20000)});
 if (!res.ok) {const categories={400:'invalid request or key',401:'authentication',403:'permission',404:'model unavailable',429:'quota or rate limit',503:'upstream unavailable'};console.error(`Gemini HTTP ${res.status}: ${categories[res.status]||'upstream failure'}`);process.exit(1);}
 const data=await res.json();const output=data.candidates?.[0]?.content?.parts?.some(p=>typeof p.text==='string'&&p.text.trim());if(!output){console.error('No text response received.');process.exit(1);}console.log(`LIVE_GEMINI_OK: ${model} returned text.`);
} catch {console.error('Gemini network error or timeout. Check connectivity and retry.');process.exit(1);}
