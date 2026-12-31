"""High-resolution game deadlines, independent of asyncio's timer quantum."""
import asyncio
from concurrent.futures import ThreadPoolExecutor
import sys
import time

# Keep one monotonic origin even where Python uses different clocks for
# perf_counter and monotonic. Tests and combat tools can inject a clock here
# without changing asyncio's own clock or account rate limits.
_offset = time.monotonic() - time.perf_counter()


def monotonic():
    return time.perf_counter() + _offset


def _sleep_until(deadline):
    remaining = deadline - monotonic()
    if remaining > 0:
        time.sleep(remaining)


class TickTimer:
    """One outstanding deadline at most. All simulation stays on the loop."""
    def __init__(self):
        # Windows asyncio's I/O completion port can wake a full timer quantum
        # late. Python 3.11+ sleep uses a waitable timer. Isolate that wait
        # from file reads, gzip, account saves and the default executor.
        self.worker = ThreadPoolExecutor(1, thread_name_prefix="tick") if sys.platform=="win32" else None

    async def wait(self, deadline):
        if self.worker and deadline > monotonic():
            await asyncio.get_running_loop().run_in_executor(self.worker, _sleep_until, deadline)
        else:
            await asyncio.sleep(max(0, deadline-monotonic()))

    def close(self):
        if self.worker:
            self.worker.shutdown(wait=False, cancel_futures=True)
