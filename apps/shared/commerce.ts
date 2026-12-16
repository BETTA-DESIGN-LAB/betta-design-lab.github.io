export const SUBSCRIPTIONS = {
  standard: {name:'Standard',monthly:4,available:false,url:'https://www.paypal.com/webapps/billing/plans/subscribe?plan_id=P-9BG80015ST343622RNMROGMQ'},
  commerciale: {name:'Commerciale',monthly:7,available:true,url:'https://www.paypal.com/webapps/billing/plans/subscribe?plan_id=P-1AM68988E03516222NMROHAQ'},
} as const;
export const monthlyPrice=(amount:number)=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(amount);
