#pragma once
#include <stdbool.h>
#include <stdint.h>
#include <stddef.h>
/* HTTP workers only exchange snapshots and requests. Camera operations stay on the UI thread. */
void zvp_lens_tick(uint64_t now);
bool zvp_lens_request(const char *op, int32_t seq);
size_t zvp_lens_json(char *out, size_t cap);
