const {HttpError}=require('../utils/validate');
// Sends a short message to the browser and keeps the details in the server log.
exports.notFound=(req,res)=>req.path.startsWith('/api/')?res.status(404).json({error:'Not found'}):res.status(404).send('Page not found');
exports.handler=(err,req,res,next)=>{
  if(res.headersSent)return next(err);
  if(err instanceof HttpError)return res.status(err.status).json({error:err.message,...err.extra});
  if(err.type==='entity.too.large')return res.status(413).json({error:'That upload is too large'});
  if(err.type==='entity.parse.failed')return res.status(400).json({error:'Invalid request'});
  console.error(req.method,req.path,err);
  res.status(500).json({error:'Something went wrong. Please try again.'});
};
