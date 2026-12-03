import test from 'node:test';
import assert from 'node:assert/strict';
import {extractPlanConstraints, buildBoundedPlan} from '../src/server/agentPlanner.ts';
const profile={weeklyHours:12,zeroBudgetMode:false,budgetInr:500,selectedCareerId:'fullstack-engineer',skills:[]};
test('explicit one-hour seven-day zero-budget Python plan overrides saved 12 hours',()=>{
 const q='I am a second-year B.Tech CSE student. I know Python, Java and SQL. I have zero budget and only one hour per day. Create a realistic 7-day roadmap to become a better full-stack developer.';
 const c=extractPlanConstraints(q,profile); assert.equal(c.dailyMinutes,60);assert.equal(c.days,7);assert.equal(c.zeroBudget,true);
 const plan=buildBoundedPlan(q,'en',profile);assert.equal(plan.weeklyPlan.length,7);assert.ok(plan.weeklyPlan.every(x=>x.includes('(60 min)')));assert.match(plan.weeklyPlan.join(' '),/Python Flask/);assert.match(plan.reply,/420 min/);
});
test('numeric minute constraints are respected',()=>{const c=extractPlanConstraints('3-day roadmap, 25 minutes a day',profile);assert.equal(c.days,3);assert.equal(c.dailyMinutes,25);});
test('weekly cap is not exceeded',()=>{const c=extractPlanConstraints('7-day roadmap with 2 hours per week',profile);assert.ok(c.dailyMinutes*7<=120);});
test('explicit daily and weekly limits both apply',()=>{const c=extractPlanConstraints('7-day roadmap: 2 hours a day but 3 hours per week',profile);assert.ok(c.dailyMinutes*7<=180);});
test('saved defaults remain unchanged',()=>{buildBoundedPlan('7-day roadmap, half hour daily','en',profile);assert.equal(profile.weeklyHours,12);});
test('unsupported large horizon is bounded',()=>{assert.equal(extractPlanConstraints('999-day roadmap, 99 hours daily',profile).days,14);});

test('explicit data analytics goal overrides saved full-stack career',()=>{
 const plan=buildBoundedPlan('7-day roadmap for a data analyst, 30 minutes daily, zero budget','en',profile);
 assert.match(plan.weeklyPlan.join(' '),/CSV/);assert.match(plan.weeklyPlan.join(' '),/SQL queries/);
 assert.ok(plan.weeklyPlan.every(x=>x.includes('(30 min)')));assert.doesNotMatch(plan.weeklyPlan.join(' '),/Express/);
});
test('saved cybersecurity and applied AI goals produce distinct safe exercises',()=>{
 const cyber=buildBoundedPlan('7-day roadmap','en',{...profile,selectedCareerId:'cybersecurity-cloud'});
 assert.match(cyber.weeklyPlan.join(' '),/Linux permissions/);assert.match(cyber.weeklyPlan.join(' '),/authorized practice scope/);
 const ai=buildBoundedPlan('7-day roadmap','en',{...profile,selectedCareerId:'applied-ai-engineer'});
 assert.match(ai.weeklyPlan.join(' '),/training and test sets/);assert.match(ai.weeklyPlan.join(' '),/data leakage/);
});
test('foundation and UX plans match their selected career',()=>{
 const school=buildBoundedPlan('7-day roadmap','en',{...profile,selectedCareerId:'stem-cs-foundation-track'});
 assert.match(school.weeklyPlan.join(' '),/education paths/);
 const ux=buildBoundedPlan('7-day roadmap for UX design','en',profile);
 assert.match(ux.weeklyPlan.join(' '),/keyboard navigation/);
});
test('zero available study time does not assign impossible tasks',()=>{
 const plan=buildBoundedPlan('7-day roadmap, 0 minutes daily','en',profile);
 assert.equal(plan.weeklyPlan.length,0);assert.match(plan.nextBestAction,/No study time/);
});
