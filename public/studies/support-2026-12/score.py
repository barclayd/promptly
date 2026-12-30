"""Run python3 score.py alongside the original responses.jsonl and reviews.json."""
import csv
import json
from pathlib import Path

root = Path(__file__).resolve().parent
cases = json.loads((root / 'tickets.json').read_text())
rows = [json.loads(line) for line in (root / 'responses.jsonl').read_text().splitlines()]
ratings = json.loads((root / 'reviews.json').read_text())
assert len(cases) == 12 and len(rows) == 24 and len(ratings) == 2
assert len({case['topic'] for case in cases}) == 12
assert [(row['topic'], row['ticket'], row['variant']) for row in rows] == [
    (case['topic'], case['ticket'], variant)
    for case in cases for variant in ('short', 'clarify')
]
# Keep the scores bound to the exact text the reviewers saw.
for review in ratings:
    assert sorted(review['order']) == list(range(len(rows)))
    assert len(review['marks']) == len(rows)
    for index, marks in zip(review['order'], review['marks']):
        assert len(marks) == 2 and all(mark in (0, 1) for mark in marks)
        assert rows[index]['reply'] == review['replies'][review['order'].index(index)]

def consensus(x, y):
    return x if x == y else ''

with (root / 'results.csv').open('w', newline='') as target:
    writer = csv.writer(target, lineterminator='\n')
    writer.writerow(['topic', 'ticket', 'variant', 'instruction', 'reply',
                     'ask_1', 'grounded_1', 'ask_2', 'grounded_2',
                     'ask_agreed', 'grounded_agreed', 'both_agreed'])
    for index, item in enumerate(rows):
        a, b = [review['marks'][review['order'].index(index)] for review in ratings]
        ask, grounded = map(consensus, a, b)
        both = '' if '' in (ask, grounded) else ask * grounded
        writer.writerow([item[k] for k in ('topic', 'ticket', 'variant', 'instruction', 'reply')]
                        + a + b + [ask, grounded, both])
