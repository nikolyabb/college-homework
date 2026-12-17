// SOAP-клиент (пользователь).
// Запуск: node client.js valutes
//         node client.js valute <код> <дата с> <дата по>
const soap = require('soap');

const PROXY = process.env.PROXY || 'http://localhost:8000/wsdl';
let clientPromise;

function getClient() {
  return (clientPromise ??= soap.createClientAsync(`${PROXY}?wsdl`, { endpoint: PROXY }));
}

const unwrap = (response) => JSON.parse(response[0].result);

async function getValutes() {
  return unwrap(await (await getClient()).getValutesAsync({}));
}

async function getValute(code, dateFrom, dateTo) {
  return unwrap(await (await getClient()).getValuteAsync({ code, dateFrom, dateTo }));
}

async function main([command, code, from, to]) {
  if (command === 'valutes') return console.log(JSON.stringify(await getValutes(), null, 2));
  if (command === 'valute') return console.log(JSON.stringify(await getValute(code, from, to), null, 2));
  console.log('Использование:\n  node client.js valutes\n  node client.js valute <код> <дата с> <дата по>');
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
