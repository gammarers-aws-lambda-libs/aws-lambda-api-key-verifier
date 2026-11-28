import { ProjenTypeScriptProject } from '@gammarers/projen-projects';
const project = new ProjenTypeScriptProject({
  name: 'aws-lambda-api-key-verifier',
  repositoryUrl: 'https://github.com/gammarers-aws-lambda-libs/aws-lambda-api-key-verifier.git',
  devDeps: [
    '@gammarers/projen-projects@^0.8.2',
  ],
});
project.synth();