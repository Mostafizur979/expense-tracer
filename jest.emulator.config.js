const { jest: base } = require('./package.json');

const logic = base.projects.find((p) => p.displayName === 'logic');

/** Tests that need a Firebase emulator, started by the test:auth and test:rules scripts. */
module.exports = { ...logic, displayName: 'emulator', roots: ['<rootDir>/firebase/tests'] };
