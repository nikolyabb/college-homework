const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const soap = require('soap');

const PORT = process.env.PORT || 8000;
const CBR_WSDL = 'https://www.cbr.ru/DailyInfoWebServ/DailyInfo.asmx?WSDL';
const WSDL = fs.readFileSync(path.join(__dirname, 'service.wsdl'), 'utf8');
const PAGE = fs.readFileSync(path.join(__dirname, 'index.html'));

function parseDate(value) {
  const dotted = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value);
  const date = dotted ? new Date(`${dotted[3]}-${dotted[2]}-${dotted[1]}T00:00:00Z`) : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`Неверная дата: ${value}`);
  return date;
}

const ddmmYYYY = (value) => new Date(value).toLocaleDateString('ru-RU');
const text = (node) => String(node ?? '').trim();

function valuteData(result) {
  const [payload] = Object.values(result[0] ?? result);
  return payload.ValuteData;
}

async function main() {
  const cbr = await soap.createClientAsync(CBR_WSDL);

  const proxy = {
    async getValutes() {
      const [onDate, valutes] = await Promise.all([
        cbr.GetCursOnDateXMLAsync({ On_date: new Date().toISOString() }),
        cbr.EnumValutesXMLAsync({ Seld: false }),
      ]);

      const rateByCharCode = new Map(
        valuteData(onDate).ValuteCursOnDate.map((row) => [text(row.VchCode), row]),
      );
      const list = valuteData(valutes).EnumValutes
        .map((row) => {
          const rate = rateByCharCode.get(text(row.VcharCode));
          return rate && {
            code: text(row.Vcode),
            name: text(row.Vname),
            value: Number(text(rate.VunitRate)),
          };
        })
        .filter(Boolean);

      return { result: JSON.stringify(list) };
    },

    async getValute({ code, dateFrom, dateTo }) {
      const result = await cbr.GetCursDynamicXMLAsync({
        FromDate: parseDate(dateFrom).toISOString(),
        ToDate: parseDate(dateTo).toISOString(),
        ValutaCode: code,
      });

      const list = valuteData(result).ValuteCursDynamic.map((row) => ({
        date: ddmmYYYY(text(row.CursDate)),
        value: Number(text(row.VunitRate)),
      }));

      return { result: JSON.stringify(list) };
    },
  };

  const service = { CbrProxyService: { CbrProxyPort: proxy } };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(PAGE);
    }

    if (url.pathname === '/api/valutes' || url.pathname === '/api/valute') {
      const send = (status, body) => {
        res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' });
        res.end(JSON.stringify(body));
      };

      try {
        const response =
          url.pathname === '/api/valutes'
            ? await proxy.getValutes()
            : await proxy.getValute({
                code: url.searchParams.get('code'),
                dateFrom: url.searchParams.get('from'),
                dateTo: url.searchParams.get('to'),
              });
        send(200, JSON.parse(response.result));
      } catch (error) {
        send(500, { error: error.message });
      }
      return;
    }

    res.writeHead(404);
    res.end();
  });

  soap.listen(server, '/wsdl', service, WSDL);
  server.listen(PORT, () => console.log(`http://localhost:${PORT}`));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
