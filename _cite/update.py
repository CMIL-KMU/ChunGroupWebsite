"""Shared local/CI publication update entry point (run from repository root)."""
import os
import subprocess
import sys

from review import check, load_data


def main():
    for command in [
        [sys.executable, '-m', 'unittest', 'discover', '-s', 'tests', '-v'],
        [sys.executable, '_cite/cite.py'],
    ]:
        subprocess.run(command, check=True)
    errors, queue = check(load_data('_data/citations.yaml'))
    if errors:
        raise ValueError('\n'.join(errors))
    lines = ['## Publication authorship review', '',
             f'Validation passed. {len(queue)} publication(s) need review.', '']
    lines += [f"- {item['title']} — `{item['id']}` ({item['reason']})" for item in queue]
    report = '\n'.join(lines) + '\n'
    print(report)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as handle:
            handle.write(report)


if __name__ == '__main__':
    main()
