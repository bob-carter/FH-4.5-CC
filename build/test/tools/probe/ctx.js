// node build/test/tools/probe/ctx.js Book line [before] [after]: the claims around a line, with status
const all=require(process.cwd()+"/build/test/claims.js").check().all; const [b,l,bf,af]=process.argv.slice(2); const L=+l;
all.filter(c=>c.book===b&&c.line>=L-(+bf||6)&&c.line<=L+(+af||3)).forEach(c=>console.log((c.line===L?">":" ")+c.line+" "+c.s+" ["+c.sec+"] "+c.text.slice(0,300)));
