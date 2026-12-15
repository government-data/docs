---
title: The lake's copies
description: This page moved to the Lake section, The lake's copies (DRBD).
sidebar:
  label: The lake's copies
---

This page moved. How the lake keeps a synchronous copy of its disk on a
replica, how to add one, switch the lake, take a machine out or promote a
replica by hand, is now in
[The lake's copies](../lake/copies/), in the [Lake](../lake/) section.

| You looked for | Now in |
|---|---|
| How the copies work, quorum, the master as tiebreaker, failover | [The lake's copies](../lake/copies/) |
| To add a replica, switch the lake, the lake's address, kernel updates | [The lake's copies](../lake/copies/#to-add-a-replica) |
| To take a machine out of the lake (the first one too), a machine that does not answer | [The lake's copies](../lake/copies/#to-take-a-machine-out-of-the-lake) |
| To promote a replica by hand when the master is lost too (`qd-node lake promote`) | [The lake's copies](../lake/copies/#to-promote-a-replica-by-hand) |
| When the disk grows | [Capacity](../lake/capacity/#grow-the-disk) |
| How big the data and system disks must be, `qd doctor`'s `lake disk` and `lake backup room` | [Capacity](../lake/capacity/#size-the-disks) |
| If the master and the lake's machine are lost together, and other failures | [Failure scenarios](../lake/failure-scenarios/) |
