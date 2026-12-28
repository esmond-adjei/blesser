"""Number each scan's runs, so follow-ups are counted and timed on their own."""

import sqlalchemy as sa

from alembic import op

revision = "0021_scan_runs"
down_revision = "0020_feed_setup"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "scan_tasks",
        sa.Column("run", sa.Integer(), nullable=False, server_default="0"),
    )
    # Old follow-ups are told apart by the gap before their tasks were queued.
    op.execute(
        """
        UPDATE scan_tasks t SET run = r.run
        FROM (
            SELECT id, sum(gap) OVER (PARTITION BY scan_id ORDER BY created_at, id) AS run
            FROM (
                SELECT t.id, t.scan_id, t.created_at,
                    CASE WHEN t.created_at - lag(t.created_at) OVER (
                        PARTITION BY t.scan_id ORDER BY t.created_at, t.id
                    ) > interval '5 seconds' THEN 1 ELSE 0 END AS gap
                FROM scan_tasks t JOIN scans s ON s.id = t.scan_id
                WHERE s.kind IN ('member', 'scheduled')
            ) gaps
        ) r
        WHERE r.id = t.id AND r.run > 0
        """
    )


def downgrade():
    op.drop_column("scan_tasks", "run")
