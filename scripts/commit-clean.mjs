import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

function git(args, opts = {}) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    ...opts,
  }).trim();
}

const message = process.argv[2] || 'Update dependencies and install docs';
git(['add', '-A']);
const tree = git(['write-tree']);
const parent = git(['rev-parse', 'HEAD']);
const msgPath = join(process.cwd(), '.git', 'CLEAN_MSG.txt');
writeFileSync(msgPath, `${message}\n`);

const env = {
  ...process.env,
  GIT_AUTHOR_NAME: 'saman-alayee',
  GIT_AUTHOR_EMAIL: 'saman.alaii10@gmail.com',
  GIT_COMMITTER_NAME: 'saman-alayee',
  GIT_COMMITTER_EMAIL: 'saman.alaii10@gmail.com',
};

const sha = execFileSync('git', ['commit-tree', tree, '-p', parent, '-F', msgPath], {
  encoding: 'utf8',
  env,
}).trim();
unlinkSync(msgPath);
git(['update-ref', 'refs/heads/main', sha]);
console.log(git(['log', '-1', '--format=full']));
