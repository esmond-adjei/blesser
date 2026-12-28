"""Requeue links that were ruled out for a region by their wording, without being read."""

from alembic import op

revision = "0022_requeue_region_guesses"
down_revision = "0021_scan_runs"
branch_labels = None
depends_on = None


def upgrade():
    op.execute(
        "UPDATE crawl_candidates SET reason = '' WHERE status = 'new' "
        "AND reason LIKE 'region_excluded:%' AND content_hash = ''"
    )


def downgrade():
    pass
