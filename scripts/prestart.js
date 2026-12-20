// Recover on Render if the build command skipped dependency installation.
if (process.env.RENDER === 'true') {
  const dependencies = Object.keys(require('../package.json').dependencies);
  const missing = dependencies.filter(name => {
    try {
      require.resolve(name);
      return false;
    } catch {
      return true;
    }
  });
  if (missing.length) {
    console.warn('Missing runtime packages:', missing.join(', '));
    console.warn('Set the Render build command to npm ci --omit=dev. Installing now.');
    require('node:child_process').execFileSync('npm', ['ci', '--omit=dev'], { stdio: 'inherit' });
  }
}
