// Explicitly approved DEVELOPMENT example. These are not production business/tax rules.
export const developmentCheckoutRules={
 currency:'INR',country:'IN',serviceablePins:['110001','400001','560001','700001'],serviceablePinPrefixes:[],
 minimumOrderPaise:0,
 methods:[{id:'standard',label:'Standard delivery',shippingPaise:4900,freeShippingAbovePaise:49900,minBusinessDays:3,maxBusinessDays:7,enabled:true}],
 cod:{enabled:true,minTotalPaise:0,maxTotalPaise:null},paymentMethods:['cod'],tax:{mode:'inclusive',rateBps:null,shippingRateBps:null},discountBps:0,quoteTtlSeconds:900,
};
