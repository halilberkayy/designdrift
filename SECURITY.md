# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | yes |

Fixes go into the latest release only.

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private reporting instead:

1. Go to the [Security tab](https://github.com/halilberkayy/designdrift/security) of this repository.
2. Choose **Report a vulnerability**.
3. Describe the problem, how to reproduce it, and the impact you see.

You should get an acknowledgement within a week. Once a fix is ready it is released together with a GitHub security advisory that credits you, unless you prefer to stay anonymous.

## What counts

Designdrift is a command-line tool that runs on your own machine. These are in scope:

- The Figma token (FIGMA_TOKEN) being printed, logged or written to a report
- HTML or script injection into the report from file names, URLs or image metadata
- Writing files outside the requested output folder

Problems that need an attacker who can already run commands as your user are out of scope.
