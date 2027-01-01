import assert from 'node:assert/strict';
const base='http://127.0.0.1:43131';
for(const path of ['/','/portal','/report','/analytics','/profile']){
 const response=await fetch(base+path);assert.equal(response.status,200);
 const html=await response.text();const bundle=html.match(/src="([^"]+\.js)"/)?.[1];assert.ok(bundle);
 const js=await(await fetch(base+bundle)).text();
 assert.match(js,/Alternate campus synthetic reviewer only/);
 assert.doesNotMatch(js,/openrouter\.ai\/api|googleapis\.com\/oauth|api\.dicebear\.com|picsum\.photos|synthetic-forbidden-should-not-appear/);
}
assert.equal((await fetch(base+'/api/complaints/my')).status,401);
assert.equal((await fetch(base+'/api/auth/google',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,503);
assert.equal((await fetch(base+'/api/unknown')).status,404);
console.log('8 built alternate preview HTTP smoke cases passed');
