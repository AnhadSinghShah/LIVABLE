"""One module per source. Each adapter turns raw bytes into document candidates."""

from livable.sources.fpj_sitemap import FpjSitemapAdapter
from livable.sources.gdelt import GdeltDocAdapter
from livable.sources.news_sitemap import (
    AmarUjalaAdapter,
    HindustanTimesAdapter,
    Ibc24Adapter,
    JagranAdapter,
    MpBreakingNewsAdapter,
    NaiduniaAdapter,
    NavbharatLiveAdapter,
    PatrikaAdapter,
)
from livable.sources.rss import GarhwalPostAdapter

ADAPTERS = {
    cls.slug: cls
    for cls in (
        FpjSitemapAdapter,
        GdeltDocAdapter,
        PatrikaAdapter,
        NaiduniaAdapter,
        AmarUjalaAdapter,
    HindustanTimesAdapter,
        JagranAdapter,
        GarhwalPostAdapter,
        MpBreakingNewsAdapter,
        NavbharatLiveAdapter,
        Ibc24Adapter,
        HindustanTimesAdapter,
    )
}
