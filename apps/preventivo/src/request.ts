export interface QuoteRequest {name:string;email:string;phone:string;project:string;notes:string;summary:string}
export function quotePayload(request:QuoteRequest){
 const name=request.name.trim(),email=request.email.trim();
 if(!name||name.length>100)throw new Error('Inserisci il tuo nome.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||/[\r\n]/.test(email))throw new Error('Inserisci un indirizzo email valido.');
 if(request.project){const url=new URL(request.project);if(!['http:','https:'].includes(url.protocol))throw new Error('Inserisci un link http o https.');if(request.project.length>20000)throw new Error('Il link è troppo lungo: scrivici per inviare il progetto completo.');}
 return {_subject:'Nuova richiesta di preventivo · Betta Design Lab',_template:'table',_url:'https://betta-design-lab.github.io/preventivo/',name,email,telefono:request.phone.trim().slice(0,40),configurazione:request.project,personalizzazioni:request.notes.trim().slice(0,1500),riepilogo:request.summary.slice(0,15000)};
}
