export type Customer={id:string;name:string;phone:string;email:string;address:string;siteAddress:string;gstin:string;notes:string;createdAt:string};
export type Item={id:string;name:string;size:string;qty:number;width:number;height:number;unit:'in'|'cm'|'mm'|'ft';area:number;rate:number;amount:number;material:string;calculationMode?:'automatic'|'manual'};
export type Doc={id:string;number:string;type:'Quotation'|'Invoice';customerId:string;customerName:string;date:string;dueDate:string;status:'Draft'|'Sent'|'Approved'|'Paid'|'Partial'|'Overdue';items:Item[];discount:number;gst:number;includeGst?:boolean;includeBankDetails?:boolean;notes:string;total:number;received:number;createdAt:string};
export type Payment={id:string;number:string;customerId:string;customerName:string;docId:string;date:string;amount:number;method:string;reference:string};
export type WorkOrder={id:string;docId:string;number:string;customerName:string;title:string;status:string;dueDate:string;progress:number};
export type Business={name:string;owner:string;phone:string;email:string;address:string;gstin:string;gst:number;currency:string;qPrefix:string;iPrefix:string;bankName?:string;accountHolder?:string;accountNumber?:string;ifsc?:string;upiId?:string};
export type Data={customers:Customer[];docs:Doc[];payments:Payment[];work:WorkOrder[];business:Business};
