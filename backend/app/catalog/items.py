"""Turning catalog rows into API output (shared by the merchant and customer routes)."""

from app.catalog.tags import full_tags
from app.models import CatalogItem
from app.schemas.catalog import CatalogItemOut, DetailRow, TagSet, mrp_info, photos_of, price_label


def item_out(item: CatalogItem) -> CatalogItemOut:
    mrp_label, discount = mrp_info(item.price_type, item.price, item.mrp)
    return CatalogItemOut(
        id=item.id,
        name=item.name,
        price_type=item.price_type,
        price=item.price,
        price_label=price_label(item.price_type, item.price),
        mrp=item.mrp if mrp_label else None,
        mrp_label=mrp_label,
        discount_percent=discount,
        description=item.description,
        image_url=item.image_url,
        image_urls=photos_of(item.image_url, item.image_urls),
        video_urls=item.video_urls or [],
        details=[DetailRow.model_validate(row) for row in item.details or []],
        is_visible=item.is_visible,
        position=item.position,
        tags=TagSet.model_construct(**full_tags(item.tags)),
        created_at=item.created_at,
        updated_at=item.updated_at,
    )
