import '@bdl/ui-kit/style.css';
import '@bdl/ui-kit/commerce.css';
import {BRAND} from '@bdl/brand';
import {brandLogo,el,initTheme,themeToggle} from '@bdl/ui-kit';
import {SUBSCRIPTIONS,monthlyPrice} from '../shared/commerce';
initTheme();
const cards=Object.entries(SUBSCRIPTIONS).map(([id,plan])=>{
 const commercial=id==='commerciale';
 const action=plan.available?el('a',{class:'bdl-btn','data-variant':'primary',href:plan.url,target:'_blank',rel:'noopener noreferrer'},'Abbonati con PayPal ↗'):el('button',{class:'bdl-btn',type:'button',disabled:true},'Disponibile prossimamente');
 return el('article',{class:'bdl-price-card','data-featured':String(commercial)},
  el('span',{class:'bdl-price-kicker'},commercial?'PER CHI CREA E VENDE':'PER I TUOI PROGETTI'),el('h2',{},plan.name),
  el('p',{class:'bdl-price-amount'},monthlyPrice(plan.monthly),el('span',{},' / mese')),
  el('p',{},commercial?'Crea con la suite e vendi gli oggetti che stampi.':'Un piano dedicato alla stampa per uso personale.'),
  el('ul',{},...(commercial?['Tutti i generatori pubblicati della suite','Licenza per vendere le stampe fisiche dei modelli Betta inclusi, mentre l’abbonamento è attivo','Rivendita e redistribuzione dei file digitali escluse']:['Stampa per uso personale, senza vendita','Generatori inclusi in fase di definizione','Acquisto non ancora disponibile']).map(text=>el('li',{},text))),action,
  el('p',{class:'bdl-hint'},commercial?'Rinnovo mensile · nessuna quota iniziale':'Ti mostreremo l’elenco completo prima di aprire gli acquisti.'));
});
document.body.append(
 el('header',{class:'bdl-topbar'},brandLogo('../'),el('a',{class:'bdl-commerce-nav',href:'../preventivo/'},'Richiedi una stampa'),el('span',{class:'bdl-spacer'}),themeToggle()),
 el('main',{class:'bdl-pricing-page'},el('a',{href:'../'},'← Torna alla home'),el('span',{class:'bdl-price-kicker'},'PREZZI E LICENZE'),el('h1',{},'Il piano per le tue idee.'),el('p',{class:'bdl-commerce-intro'},'Scegli come usare le tue creazioni: per te oppure per vendere le stampe finite.'),
  el('section',{class:'bdl-price-grid','aria-label':'Confronta gli abbonamenti'},...cards),
  el('section',{class:'bdl-commerce-details'},el('h2',{},'Come funziona'),
   el('p',{},'Il pagamento e il rinnovo avvengono su PayPal. Prima di confermare vedrai importo e frequenza. Puoi annullare i rinnovi dal tuo conto PayPal in qualsiasi momento.'),
   el('p',{},'Il piano Commerciale autorizza la vendita delle stampe fisiche dei modelli Betta inclusi durante il periodo pagato. Non permette di vendere, condividere o redistribuire i file digitali. Loghi, immagini e contenuti caricati da te richiedono i relativi diritti.'),
   el('p',{},'Conserva la ricevuta PayPal come riferimento dell’abbonamento. Il pagamento non crea un account nella suite.'),
   el('h2',{},'Vuoi che stampiamo per te?'),el('p',{},'L’abbonamento non comprende oggetti stampati o spedizioni. Invia il progetto e le tue preferenze: riceveremo la richiesta e ti risponderemo via email.'),el('a',{class:'bdl-btn',href:'../preventivo/'},'Richiedi un preventivo'),el('p',{class:'bdl-hint'},'Hai dubbi sulla licenza? ',el('a',{href:BRAND.urls.support},BRAND.email)))));
