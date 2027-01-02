# Publishing pngjs

After updating the version, run these commands from a clean checkout on Linux or macOS with Node.js, npm and Yarn Classic installed.

```sh
yarn install --frozen-lockfile
yarn test
yarn pack:release
```

The last command rebuilds `browser.js`, creates the npm tarball and checks that files have mode `0644` and any directory entries have mode `0755`. Without execute permission on directories, users can get permission errors when unpacking the archive ([#381](https://github.com/pngjs/pngjs/issues/381)).

If the check passes, publish the exact filename printed by the command with `npm publish ./pngjs-X.Y.Z.tgz`. Running a publish command without the filename would pack the directory again, bypassing the check.
