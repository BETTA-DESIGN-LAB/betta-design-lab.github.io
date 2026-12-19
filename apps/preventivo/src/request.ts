import {BRAND} from '@bdl/brand';
// Web3Forms explicitly supplies this public form key for browser-side integration.
export const FORM_ACCESS_KEY='baa43f32-37ea-48f2-8991-fe5aad773861';
export interface QuoteRequest {name:string;email:string;phone:string;project:string;notes:string;summary:string}
export function quotePayload(request:QuoteRequest){
 const name=request.name.trim(),email=request.email.trim();
 if(!name||name.length>100)throw new Error('Inserisci il tuo nome.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||/[\r\n]/.test(email))throw new Error('Inserisci un indirizzo email valido.');
 if(request.project){const url=new URL(request.project);if(!['http:','https:'].includes(url.protocol))throw new Error('Inserisci un link http o https.');if(request.project.length>20000)throw new Error('Il link è troppo lungo: scrivici per inviare il progetto completo.');}
 return {_subject:'Nuova richiesta di preventivo · Betta Design Lab',_template:'table',_url:'https://betta-design-lab.github.io/preventivo/',name,email,telefono:request.phone.trim().slice(0,40),configurazione:request.project,personalizzazioni:request.notes.trim().slice(0,1500),riepilogo:request.summary.slice(0,15000)};
}
export function quoteMailto(request:QuoteRequest){
 const p=quotePayload(request),body=['Richiesta di preventivo — nessun ordine o pagamento','Nome: '+p.name,'Email: '+p.email,'Telefono: '+p.telefono,'Configurazione: '+p.configurazione,'Personalizzazioni: '+p.personalizzazioni,p.riepilogo].join('\n\n');
 return 'mailto:'+BRAND.email+'?subject='+encodeURIComponent(p._subject)+'&body='+encodeURIComponent(body);
}
export function web3Payload(request:QuoteRequest){
 const p=quotePayload(request);
 return {access_key:FORM_ACCESS_KEY,subject:p._subject,from_name:'Betta Design Lab · Preventivi',name:p.name,email:p.email,telefono:p.telefono,configurazione:p.configurazione,personalizzazioni:p.personalizzazioni,message:p.riepilogo,botcheck:false};
}
export async function sendQuote(request:QuoteRequest){
 const payload=web3Payload(request);
 try{
  const response=await fetch('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
  const result=await response.json();
  if(!response.ok||result.success!==true)throw new Error('Invio non confermato. Puoi usare l’email alternativa qui sotto.');
 }catch(error){
  if(error instanceof Error&&error.message.startsWith('Invio non confermato'))throw error;
  throw new Error('Non abbiamo ricevuto conferma dal servizio. Evita invii ripetuti; se necessario usa l’email alternativa.');
 }
}
