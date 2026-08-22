const mindee = require('mindee');
console.log('Keys in ReceiptV5 class:', Object.getOwnPropertyNames(mindee.v1.product.ReceiptV5));
console.log('Prototype keys of ReceiptV5:', Object.getOwnPropertyNames(Object.getPrototypeOf(mindee.v1.product.ReceiptV5)));
console.log('parametersClass on ReceiptV5:', mindee.v1.product.ReceiptV5.parametersClass);
console.log('Is parametersClass a constructor?:', typeof mindee.v1.product.ReceiptV5.parametersClass);
