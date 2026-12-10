import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { baseDoctorEnv, checkoutSkills, doctorKinds, isWindows, makeUpstreamRepo, runDoctor,
  samePath, skillLinkTarget, writeDoctorTree, writeFakeGit } from './doctor-fixtures.js';

for (const kind of doctorKinds()) {
  test(`${kind} detects agy and maintains Antigravity's personal skills`, async () => {
    const root = await mkdtemp(join(tmpdir(), 'shiori-agy-'));
    const home = join(root, 'home');
    const binDir = join(root, 'bin');
    const workDir = join(root, 'work');
    const skills = join(home, '.gemini/config/skills');
    await mkdir(home);
    const gitEnv = await writeFakeGit(binDir, await makeUpstreamRepo());
    await writeDoctorTree(workDir);
    await writeFile(join(binDir, isWindows ? 'agy.cmd' : 'agy'), isWindows ? '@exit /b 42' : '#!/bin/sh\nexit 42\n', { mode: 0o755 });
    const env = baseDoctorEnv(home, { binDir, gitEnv });
    const run = operation => {
      const result = runDoctor(workDir, operation, { kind, home, env });
      assert.equal(result.status, 0, result.stderr + result.stdout);
      return result;
    };
    assert.match(run({}).stdout, /^detected:.*\bantigravity\b/m);
    assert.equal(existsSync(skills), false);
    await mkdir(join(skills, 'beta'), { recursive: true });
    await writeFile(join(skills, 'beta/SKILL.md'), 'personal');
    run({ install: ['agy'] });
    run({ update: ['antigravity'] });
    assert.ok(samePath(skillLinkTarget(join(skills, 'alpha')), checkoutSkills(home, 'alpha')));
    assert.equal(await readFile(join(skills, 'beta/SKILL.md'), 'utf8'), 'personal');
    assert.equal(existsSync(join(home, '.agents/skills/alpha')), false);
    assert.match(await readFile(join(home, '.local/state/shiori/installed-hosts'), 'utf8'), /^antigravity$/m);
  });
}
