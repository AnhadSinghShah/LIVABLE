"""One module per source. Each adapter turns raw bytes into document candidates."""

from livable.sources.fpj_sitemap import FpjSitemapAdapter
from livable.sources.gdelt import GdeltDocAdapter

ADAPTERS = {
    FpjSitemapAdapter.slug: FpjSitemapAdapter,
    GdeltDocAdapter.slug: GdeltDocAdapter,
}
