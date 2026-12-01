"""Aggregate train manning across the fleet and dashboard line groups."""

from collections.abc import Sequence
from dataclasses import dataclass

from src.domain.train_manning import TrainManningReport


@dataclass
class ManningPercentages:
    """Calculate aggregate manning for the fleet and each dashboard line group."""

    @staticmethod
    def calculate(
        train_reports: Sequence[TrainManningReport],
    ) -> tuple[float | None, float | None, float | None]:
        """Return fleet, M1/M2, and M3/M4 manned-time shares on a 0-100 scale.

        Each share is weighted by running time and is None when its scope has
        no positive running time. A train serving both groups counts in each.
        """
        total_time = 0
        total_manning_time = 0

        m1m2_total_time = 0
        m1m2_total_manning_time = 0
        m3m4_total_time = 0
        m3m4_total_manning_time = 0

        for report in train_reports:
            if report.train.line_ids.intersection({"M1", "M2"}):
                m1m2_total_time += report.running_time.total_seconds()
                m1m2_total_manning_time += report.manned_time.total_seconds()
            if report.train.line_ids.intersection({"M3", "M4"}):
                m3m4_total_time += report.running_time.total_seconds()
                m3m4_total_manning_time += report.manned_time.total_seconds()
            total_time += report.running_time.total_seconds()
            total_manning_time += report.manned_time.total_seconds()

        total_manning_percent = (
            total_manning_time / total_time * 100 if total_time > 0 else None
        )
        m1m2_manning_percent = (
            m1m2_total_manning_time / m1m2_total_time * 100
            if m1m2_total_time > 0
            else None
        )
        m3m4_manning_percent = (
            m3m4_total_manning_time / m3m4_total_time * 100
            if m3m4_total_time > 0
            else None
        )
        return total_manning_percent, m1m2_manning_percent, m3m4_manning_percent
