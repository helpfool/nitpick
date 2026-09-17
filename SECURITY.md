# Security Policy

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

Use GitHub's private reporting instead: go to the **Security** tab of this repository and
choose **Report a vulnerability**. That opens a private channel visible only to the
maintainers.

Please include what you found, how to reproduce it, and what an attacker could do with it.
You will get a first reply within 7 days.

## What matters most in this project

Nitpick runs a small web server on your own machine so the dashboard can talk to the
engine. Anything affecting that is treated as high severity:

- The server must bind to `127.0.0.1` only, never to a network-reachable address.
- File serving must stay inside the project's own folder. Path traversal is a serious bug.
- The engine runs system commands (`ping`, `traceroute`, `lsof`). Any way to influence
  those commands with attacker-controlled input is a serious bug.
- Anything that causes the app to write outside its own folder, or to change a system
  setting, is a bug by definition. See CONTRIBUTING.md.

## Supported versions

The latest release is supported. This is a small project; older versions are not patched.
