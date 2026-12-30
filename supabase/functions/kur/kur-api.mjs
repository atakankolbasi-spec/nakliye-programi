// Merkez Bankası günlük kurunu okur ve programa sade bir yanıt verir. Kişisel ya da firma verisi taşımaz.
export const KAYNAK='https://www.tcmb.gov.tr/kurlar/today.xml';
const KODLAR=['EUR','USD'];
export function coz(xml){
 const t=/<Tarih_Date[^>]*\sTarih="(\d{2})\.(\d{2})\.(\d{4})"/.exec(xml);
 if(!t)throw Error('tarih');
 const kurlar={TRY:1};
 for(const kod of KODLAR){
   const blok=new RegExp('<Currency[^>]*\\sKod="'+kod+'"[^>]*>([\\s\\S]*?)</Currency>').exec(xml)?.[1]??'';
   const birim=Number(/<Unit>\s*(\d+)\s*<\/Unit>/.exec(blok)?.[1]);
   const satis=Number(/<ForexSelling>\s*([\d.]+)\s*<\/ForexSelling>/.exec(blok)?.[1]);
   if(!(birim>0)||!(satis>0)||satis/birim>100000)throw Error('kur');
   kurlar[kod]=Math.round(satis/birim*10000)/10000;
 }
 return {tarih:t[3]+'-'+t[2]+'-'+t[1],kurlar,kaynak:'TCMB DÖVİZ SATIŞ'};
}
export function hazirla(origin,getir=fetch,simdi=Date.now,omur=30*60*1000){
 let sakli=null,zaman=0;
 const baslik={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'GET, OPTIONS',Vary:'Origin'};
 return async req=>{
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers:baslik});
   if(req.method!=='GET')return new Response(null,{status:405,headers:baslik});
   if(!sakli||simdi()-zaman>omur){
     try{
       const res=await getir(KAYNAK,{redirect:'error',signal:AbortSignal.timeout(8000)});
       if(!res.ok)throw Error();
       const metin=await res.text();
       if(metin.length>400000)throw Error();
       sakli=coz(metin);zaman=simdi();
     }catch{
       // Kaynak yanıt vermezse son alınan kur verilir; hiç alınmadıysa program elle girişe döner.
       if(!sakli)return Response.json({hata:'kur_alinamadi'},{status:503,headers:baslik});
     }
   }
   return Response.json(sakli,{headers:{...baslik,'Cache-Control':'public, max-age=600'}});
 };
}
