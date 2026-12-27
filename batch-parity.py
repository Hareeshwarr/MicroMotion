"""Optional test. Run node batch-test.mjs /tmp then python batch-parity.py /tmp with JAX available."""
import json
import sys
from src.batch import run, model, xp, np

for spec, expected, nominal in json.load(open(sys.argv[1]+'/batch-fixtures.json')):
    j=spec['job']
    np.testing.assert_allclose(model(j['robot'],xp.asarray(j['v'],dtype=xp.float32)),nominal,rtol=.00002)
    result=run(spec,False)
    for key in ('index','hits'):
        assert expected[key]==result[key], (j['robot'],j['output'],key,expected[key],result[key])
print('All 24 outputs agree on selected index and training hits.')
