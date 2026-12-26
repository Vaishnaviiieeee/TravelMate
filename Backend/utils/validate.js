// Small input checks used by the routes. Each returns a clean value or null.
exports.wrap=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
exports.int=(v,min,max)=>{const n=typeof v==='string'&&/^-?\d+$/.test(v.trim())?Number(v):v;return Number.isInteger(n)&&n>=min&&n<=max?n:null};
exports.isoDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v?v:null;
exports.text=(v,min,max)=>{const s=typeof v==='string'?v.trim():'';return s.length>=min&&s.length<=max?s:null};
exports.email=v=>{const s=typeof v==='string'?v.trim().toLowerCase():'';return s.length<=190&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:null};
exports.password=v=>typeof v==='string'&&v.length>=8&&Buffer.byteLength(v)<=72&&/[A-Za-z]/.test(v)&&/\d/.test(v)?v:null; // bcrypt only reads the first 72 bytes
exports.addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
class HttpError extends Error{constructor(status,message,extra){super(message);this.status=status;this.extra=extra}}
exports.HttpError=HttpError;
