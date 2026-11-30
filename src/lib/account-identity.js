export function accountIdentity(user){
 const name=(user?.name||user?.email||'Account').trim()||'Account';
 const words=name.split(/\s+/),initials=(Array.from(words[0])[0]+(words.length>1?Array.from(words.at(-1))[0]:'')).toLocaleUpperCase();
 let picture='';try{const url=new URL(user?.picture);if(url.protocol==='https:'&&(url.hostname==='googleusercontent.com'||url.hostname.endsWith('.googleusercontent.com'))&&!url.username&&!url.password)picture=url.href;}catch{}
 return {name,initials,picture};
}
