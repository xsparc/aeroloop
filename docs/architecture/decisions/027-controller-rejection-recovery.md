# ADR 027: reset controller state on every rejected sample

Accepted for the 9 December 2026 portfolio development sweep (AL-030).

The C++ PID resets its integral when it rejects an invalid sample. The Python
bridge instead rejected malformed vectors and saturation feedback before entering
C++, leaving the previous integral intact. After 200 samples with a 0.5 rad/s
roll error, a rejected NaN sample was followed by 0.05 effort at zero error.
This is an execution-boundary inconsistency in the core control workflow.

Expose an explicit, null-safe `al_rate_reset` C function and a Python `reset`
method. Every rejected Python sample resets the live controller before raising
`ValidationError`, including conversion failures and invalid interval/armed flags.
The C interface also resets on null input arrays and invalid armed values, and
zeros writable output on rejection. C callers own valid handle lifetimes, pointer
capacities and serialization; these remain caller obligations.

A shared C-compatible header declares the ABI and platform exports. The native
test links the actual shared library. Python tests exercise the actual ctypes
bridge, accumulated state, rejection, recovery, explicit resets, two independent
handles and closed use. Windows hosted CI joins the existing Linux checks so
DLL exports and multi-configuration build layouts are exercised.

The controller still requires valid data before a new command is accepted.
This is simulation software; the change does not establish a physical-flight
safety case. The contact-geometry study and AL-010 yaw refinement remain open.
