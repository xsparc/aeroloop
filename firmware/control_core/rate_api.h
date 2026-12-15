#pragma once

#ifdef _WIN32
#ifdef AL_BUILD_DLL
#define AL_RATE_API __declspec(dllexport)
#else
#define AL_RATE_API __declspec(dllimport)
#endif
#else
#define AL_RATE_API __attribute__((visibility("default")))
#endif

#ifdef __cplusplus
#define AL_RATE_NOEXCEPT noexcept
extern "C" {
#else
#define AL_RATE_NOEXCEPT
#endif

/* Each live handle owns independent PID state; callers serialize access to it. */
AL_RATE_API void* al_rate_create(void) AL_RATE_NOEXCEPT;
AL_RATE_API void al_rate_destroy(void* handle) AL_RATE_NOEXCEPT;
AL_RATE_API void al_rate_reset(void* handle) AL_RATE_NOEXCEPT;

/* Arrays contain three elements. Returns 1 on success, 0 on rejection.
 * Rejection resets live state and zeros effort when its pointer is non-null.
 * Null reset/destroy are harmless. Destroyed/non-owned handles are invalid.
 * Armed is exactly 0 or 1. Pointer capacities remain the caller's obligation. */
AL_RATE_API int al_rate_step(void* handle, const double* rate, const double* setpoint,
                            const double* acceleration, const unsigned* saturation,
                            double dt, int armed, double* effort) AL_RATE_NOEXCEPT;

#ifdef __cplusplus
}
#endif
