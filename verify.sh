#!/bin/sh
set -eu
node build.cjs
node hull-test.cjs
node terrain-v10-test.cjs
node economy-test.cjs
node progression-v10-test.cjs
FAST=1 QA_TEST=v11-test.cjs bash qa.sh
node smoke.cjs
