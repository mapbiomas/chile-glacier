# MapBiomas Chile — Glaciers, Collection 01

Google Earth Engine scripts for glacier mapping (30 m), **Collection 01**.

## Structure

| Folder | Description |
|--------|-------------|
| `MODULES/` | Shared GEE modules (mosaic, spectral indexes, getimages) |
| `MOSAICS/` | Mosaic export templates |
| `CLASSIFICATION/` | Random Forest classification |
| `POST-PROCESS/` | Gap-fill, integration, temporal/spatial filters, national merge |
| `POST-PROCESS/PATAGONIA/` | Austral / E7-8-9 specific workflow |

## Pipelines

### N+C+Sur (MZ123)

`POST-PROCESS/README.md` — gap-fill → integrate → temporal → spatial → national merge.

### Patagonia (E7-8-9)

`POST-PROCESS/PATAGONIA/README.md` — water correction → frequency fill → temporal (`gainK=3`) → spatial (2 ha).

## Classes

| Value | Meaning |
|-------|---------|
| 25 | Non-glacier |
| 27 | Not observed |
| 34 | Glacier |

## Contact

MapBiomas Chile — chilemapbiomas@gmail.com
