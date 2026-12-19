"""deploy/deploy.sh, run for real against throwaway repos.

Each test makes a bare "GitHub" repo and a checkout of it standing in for
prod, pushes a new commit, and runs deploy.sh on the checkout. Everything
outside git is a stand-in on PATH or in the fake venv that writes what it
was asked to do into a log:
  curl     answers the CI check with a passed run, and the health check OK
  sudo     (systemctl restart)
  pip      (install -r requirements.txt)
  python   runs the stand-in manage.py, which logs "migrate"
No network, no systemd, nothing outside the temp folder.
"""
import os
import shutil
import stat
import subprocess

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEPLOY = os.path.join(ROOT, 'deploy', 'deploy.sh')

pytestmark = pytest.mark.skipif(not (shutil.which('bash') and shutil.which('git')),
                                reason='needs bash and git')

GIT_ENV = {
    'GIT_AUTHOR_NAME': 'test', 'GIT_AUTHOR_EMAIL': 'test@example.invalid',
    'GIT_COMMITTER_NAME': 'test', 'GIT_COMMITTER_EMAIL': 'test@example.invalid',
    'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_CONFIG_NOSYSTEM': '1',
}


def _script(path, body):
    with open(path, 'w') as f:
        f.write('#!/usr/bin/env bash\n' + body + '\n')
    os.chmod(path, os.stat(path).st_mode | stat.S_IXUSR)


@pytest.fixture
def prod(tmp_path):
    """A 'GitHub' bare repo, a 'prod' checkout of it, and the stand-ins.
    Returns helpers: commit(files) pushes a new commit to the bare repo,
    deploy() runs deploy.sh and returns (exit code, output, log lines)."""
    env = {**os.environ, **GIT_ENV}
    log = tmp_path / 'calls.log'
    log.write_text('')
    origin, work, app = tmp_path / 'origin.git', tmp_path / 'work', tmp_path / 'prod'

    def git(*args, cwd):
        subprocess.run(['git', *args], cwd=cwd, env=env, check=True, capture_output=True)

    git('init', '--bare', '-b', 'main', str(origin), cwd=tmp_path)
    git('clone', str(origin), str(work), cwd=tmp_path)
    (work / 'app.py').write_text('# app\n')
    (work / 'manage.py').write_text(
        'import os\nopen(os.environ["DEPLOY_LOG"], "a").write("migrate\\n")\n')
    (work / 'requirements.txt').write_text('flask\n')
    (work / 'site').mkdir()
    (work / 'site' / 'index.astro').write_text('<p>site</p>\n')
    git('add', '.', cwd=work)
    git('commit', '-m', 'first', cwd=work)
    git('push', 'origin', 'main', cwd=work)
    git('clone', str(origin), str(app), cwd=tmp_path)

    bin_dir, venv = tmp_path / 'bin', tmp_path / 'venv'
    bin_dir.mkdir()
    (venv / 'bin').mkdir(parents=True)
    _script(bin_dir / 'curl', 'case "$*" in *api.github.com*) '
            'echo \'{"check_runs": [{"conclusion": "success"}]}\' ;; esac')
    _script(bin_dir / 'sudo', 'echo "sudo $*" >> "$DEPLOY_LOG"')
    _script(venv / 'bin' / 'pip', 'echo "pip $*" >> "$DEPLOY_LOG"')
    _script(venv / 'bin' / 'python', 'exec python3 "$@"')

    def commit(files):
        for name, text in files.items():
            path = work / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text)
        git('add', '.', cwd=work)
        git('commit', '-m', 'change', cwd=work)
        git('push', 'origin', 'main', cwd=work)

    def deploy():
        run = subprocess.run(
            ['bash', DEPLOY], capture_output=True, text=True,
            env={**env, 'PATH': f'{bin_dir}:{os.environ["PATH"]}', 'APP_DIR': str(app),
                 'VENV': str(venv), 'DEPLOY_LOG': str(log), 'HEALTH_URL': 'http://health.invalid/'})
        head = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=app, env=env,
                              capture_output=True, text=True).stdout.strip()
        tip = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=work, env=env,
                             capture_output=True, text=True).stdout.strip()
        return run.returncode, run.stdout + run.stderr, log.read_text().split('\n'), head == tip

    return commit, deploy


def test_site_only_commit_fast_forwards_without_a_restart(prod):
    commit, deploy = prod
    commit({'site/index.astro': '<p>new</p>\n', 'site/src/docs.ts': 'export {};\n'})
    code, out, calls, updated = deploy()
    assert code == 0, out
    assert updated, 'prod should be on the new commit'
    assert 'site/ only' in out
    assert not any('restart' in c or c == 'migrate' or c.startswith('pip') for c in calls), calls


def test_app_commit_migrates_and_restarts(prod):
    commit, deploy = prod
    commit({'app.py': '# changed\n'})
    code, out, calls, updated = deploy()
    assert code == 0, out
    assert updated
    assert 'migrate' in calls
    assert any('systemctl restart' in c for c in calls), calls
    assert 'site/ only' not in out


def test_mixed_commit_is_a_full_deploy(prod):
    """One file outside site/ is enough for the restart"""
    commit, deploy = prod
    commit({'site/index.astro': '<p>new</p>\n', 'requirements.txt': 'flask\nbcrypt\n'})
    code, out, calls, updated = deploy()
    assert code == 0, out
    assert updated
    assert any(c.startswith('pip install') for c in calls), calls
    assert any('systemctl restart' in c for c in calls), calls
