"""One module per source. Each adapter turns raw bytes into document candidates."""

from livable.sources.fpj_sitemap import FpjSitemapAdapter
from livable.sources.gdelt import GdeltDocAdapter
from livable.sources.news_sitemap import (
    AajTakAdapter,
    AmarUjalaAdapter,
    HindustanTimesAdapter,
    Ibc24Adapter,
    JagranAdapter,
    LalluramAdapter,
    LiveHindustanAdapter,
    NaiduniaAdapter,
    NavbharatLiveAdapter,
    NavbharatTimesAdapter,
    PatrikaAdapter,
    RajExpressAdapter,
    TimesOfIndiaAdapter,
)
from livable.sources.rss import GarhwalPostAdapter, PioneerEdgeAdapter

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
        HindustanTimesAdapter,
        NavbharatTimesAdapter,
        TimesOfIndiaAdapter,
        LiveHindustanAdapter,
        AajTakAdapter,
        LalluramAdapter,
        Ibc24Adapter,
        NavbharatLiveAdapter,
        RajExpressAdapter,
        PioneerEdgeAdapter,
    )
}
