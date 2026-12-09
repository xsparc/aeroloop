#include "rate_api.h"
#include <cstdlib>
#include <iostream>
#include <limits>

void require(bool ok, const char* message) {
    if (!ok) { std::cerr << message << '\n'; std::exit(1); }
}

int main() {
    void* handle = al_rate_create();
    require(handle != nullptr, "allocation");
    double zero[3]{}, target[3]{0.5, 0., 0.}, effort[3]{};
    unsigned saturation[3]{};
    const auto prime = [&]() {
        for (unsigned i = 0; i < 200; ++i)
            require(al_rate_step(handle, zero, target, zero, saturation, .005, 1, effort) == 1, "prime");
    };
    const auto clean = [&]() {
        require(al_rate_step(handle, zero, zero, zero, saturation, .005, 1, effort) == 1, "recovery");
        require(effort[0] == 0. && effort[1] == 0. && effort[2] == 0., "stale integral after rejection");
    };
    for (unsigned missing = 0; missing < 5; ++missing) {
        prime();
        require(al_rate_step(handle, missing == 0 ? nullptr : zero,
            missing == 1 ? nullptr : target, missing == 2 ? nullptr : zero,
            missing == 3 ? nullptr : saturation, .005, 1,
            missing == 4 ? nullptr : effort) == 0, "null input rejected");
        if (missing != 4) require(effort[0] == 0., "rejected effort cleared");
        clean();
    }
    for (double dt : {0., 0.021, std::numeric_limits<double>::quiet_NaN()}) {
        prime();
        require(al_rate_step(handle, zero, target, zero, saturation, dt, 1, effort) == 0, "bad interval");
        clean();
    }
    prime();
    require(al_rate_step(handle, zero, target, zero, saturation, .005, 2, effort) == 0, "bad armed flag");
    clean();
    prime(); al_rate_reset(handle); clean();
    al_rate_destroy(handle);
    al_rate_reset(nullptr); al_rate_destroy(nullptr);
    effort[0] = 9.;
    require(al_rate_step(nullptr, zero, target, zero, saturation, .005, 1, effort) == 0, "null handle");
    require(effort[0] == 0., "null handle output cleared");
}
