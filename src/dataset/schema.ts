/**
 * Re-export the comedic-moods-v0 capture row contract from its runtime home (`../capture-schema.js`)
 * so offline dataset and evaluation scripts continue importing `./schema.js` unchanged while
 * `tsconfig.build.json` excludes `src/dataset/` from the published npm tarball.
 */
export * from '../capture-schema.js';
