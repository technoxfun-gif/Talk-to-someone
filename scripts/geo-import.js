// GeoNames TSV -> JSON import engine (Project Infinity).
// Source: GeoNames geographical database, CC-BY 4.0 (https://www.geonames.org).
// Attribution required: "GeoNames" with link. Download cities5000.zip /
// admin1CodesASCII.txt / countryInfo.txt from https://download.geonames.org/export/dump/
// Usage:
//   node scripts/geo-import.js cities5000.txt out-cities.json [--min-pop 50000] [--limit 100000]
//   node scripts/geo-import.js --sample   (built-in sample, for tests)
// Output: {source,license,generatedAt,count,records:[{id,name,country,admin1,lat,lon,population,timezone}]}
const fs = require('fs');

function parseGeoNamesCities(text, opts = {}) {
  const minPop = opts.minPop || 0;
  const limit = opts.limit || Infinity;
  const records = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const f = line.split('\t');
    // GeoNames cities format: geonameid,name,asciiname,alternatenames,lat,lon,
    // feature class,feature code,country code,cc2,admin1,admin2,admin3,admin4,
    // population,elevation,dem,timezone,modification date
    if (f.length < 19) continue;
    const population = Number(f[14]) || 0;
    if (population < minPop) continue;
    records.push({
      id: Number(f[0]), name: f[1], asciiName: f[2],
      lat: Number(f[4]), lon: Number(f[5]),
      country: f[8], admin1: f[10], admin2: f[11],
      population, timezone: f[17],
    });
    if (records.length >= limit) break;
  }
  return records;
}

function parseAdmin1(text) {
  // admin1CodesASCII.txt: code \t name \t asciiname \t geonameid  (code = CC.admin1)
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const f = line.split('\t');
    if (f.length < 4) continue;
    const [country, admin1] = f[0].split('.');
    out.push({ country, admin1, name: f[1], id: Number(f[3]) });
  }
  return out;
}

const SAMPLE = [
  '1273294\tDelhi\tDelhi\tDilli\t28.65195\t77.23149\tP\tPPLC\tIN\t\t07\t\t\t\t10927986\t\t216\tAsia/Kolkata\t2024-01-01',
  '1269743\tJaipur\tJaipur\t\t26.91962\t75.78781\tP\tPPLA\tIN\t\t29\t\t\t\t3046163\t\t431\tAsia/Kolkata\t2024-01-01',
  '1733046\tKuala Lumpur\tKuala Lumpur\tKL\t3.1412\t101.68653\tP\tPPLC\tMY\t\t14\t\t\t\t1627172\t\t66\tAsia/Kuala_Lumpur\t2024-01-01',
  'bad\tline',
].join('\n');

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--sample')) {
    const records = parseGeoNamesCities(SAMPLE);
    console.log(JSON.stringify({ source: 'GeoNames (sample)', license: 'CC-BY 4.0', count: records.length, records }, null, 2));
    if (records.length !== 3 || records[0].name !== 'Delhi') { console.error('SAMPLE TEST FAILED'); process.exit(1); }
    console.log('SAMPLE TEST OK');
  } else if (args[0] && args[1]) {
    const minPop = Number((args.find(a => a.startsWith('--min-pop=')) || '').split('=')[1]) || 0;
    const limit = Number((args.find(a => a.startsWith('--limit=')) || '').split('=')[1]) || Infinity;
    const text = fs.readFileSync(args[0], 'utf8');
    const records = args[0].includes('admin1') ? parseAdmin1(text) : parseGeoNamesCities(text, { minPop, limit });
    const out = { source: 'GeoNames https://www.geonames.org', license: 'CC-BY 4.0', generatedAt: new Date().toISOString(), count: records.length, records };
    fs.writeFileSync(args[1], JSON.stringify(out));
    console.log('Wrote', records.length, 'records to', args[1]);
  } else {
    console.log('Usage: node scripts/geo-import.js <geonames.tsv> <out.json> [--min-pop=N] [--limit=N] | --sample');
  }
}
module.exports = { parseGeoNamesCities, parseAdmin1 };
