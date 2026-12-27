export const money=value=>'$'+Number(value).toFixed(2);
export const compact=value=>Intl.NumberFormat('en',{notation:'compact'}).format(value);
export const accessLabel=level=>['FREE','ROSE','BLUSH'][level]||'PREMIUM';
