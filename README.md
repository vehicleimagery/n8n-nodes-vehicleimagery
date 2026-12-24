# @vehicleimagery/n8n-nodes-vehicleimagery

[![npm version](https://img.shields.io/npm/v/@vehicleimagery/n8n-nodes-vehicleimagery.svg)](https://www.npmjs.com/package/@vehicleimagery/n8n-nodes-vehicleimagery)
[![license](https://img.shields.io/npm/l/@vehicleimagery/n8n-nodes-vehicleimagery.svg)](./LICENSE.md)

This is the official n8n community node of [Vehicle Imagery](https://vehicleimagery.com/). It lets you use the Vehicle Imagery [car image API](https://vehicleimagery.com/documentation) in your n8n workflows: studio-quality car images by brand, model and year, by VIN or by licence plate, in the paint color you need.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/reference/license/) workflow automation platform.

[Installation](#installation) · [Operations](#operations) · [Credentials](#credentials) · [Image options](#image-options) · [Example workflows](#example-workflows) · [Compatibility](#compatibility) · [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and enter this package name:

```
@vehicleimagery/n8n-nodes-vehicleimagery
```

## Operations

| Resource | Operation                                  | What it does                                                    |
| -------- | ------------------------------------------ | --------------------------------------------------------------- |
| Image    | Get                                        | Image of a vehicle by brand, model, year, variant and trim      |
| Image    | Get by Vehicle ID                          | Image of a vehicle by its permanent ID                          |
| Image    | Get for Model                              | One image of a model, without knowing year, variant or trim     |
| Vehicle  | Search                                     | Find brands and models by free text, spelling mistakes are fine |
| Vehicle  | Get                                        | Views, colors and features of a vehicle                         |
| Vehicle  | Look Up by VIN                             | The vehicle behind a VIN, with its images                       |
| Vehicle  | Look Up by Licence Plate                   | The vehicle behind a licence plate, with its images             |
| Catalog  | Get Brands, Models, Years, Variants, Trims | Browse the catalog step by step                                 |

Brand, model, year, variant, trim and view are dropdowns that load the values from the catalog. You can also enter a name or an expression.

The VIN and licence plate lookups are in beta and must be enabled for your API key. Licence plate coverage depends on the country.

The node can also be used as a tool by the n8n AI Agent.

## Credentials

You need a Vehicle Imagery API key.

1. [Contact us](https://vehicleimagery.com/contact) to get access.
2. In n8n, create a new credential of the type **Vehicle Imagery API**.
3. Enter your API key and save. n8n tests the key right away.

The key is only sent to `api.vehicleimagery.com`, in the `x-api-key` header.

## Image options

Every image operation accepts these options: paint, format (PNG, WebP, JPEG, AVIF), width, height, quality, resolution, aspect ratio, shadow, transparent background, ground contact and floor reflection. With the API v2 add-on you can also set the lights, the background color, the windows and the licence plate.

If a vehicle or your plan does not support an option, the closest valid value is used. The field `errornotes` then tells you what was changed, so a workflow never breaks because of an option.

The field `image_url` is a signed URL that you can embed directly in a page. It stays valid for about 7 days. Turn on **Download Image** to pass the image on as a file instead, for example to an e-mail or a quote. The [image licence](https://vehicleimagery.com/license) allows you to cache an image for up to seven days.

## Example workflows

**Add images to a list of vehicles**

1. **Google Sheets**: read the rows with brand, model and year.
2. **Vehicle Imagery** (Image: Get for Model): set brand and model by expression, add the year as a model filter.
3. **Google Sheets**: write `image_url` back to the row.

**Create a listing from a VIN**

1. **Webhook**: receive the VIN from your dealer management system.
2. **Vehicle Imagery** (Vehicle: Look Up by VIN): get make, model, year and images.
3. **HTTP Request**: create the listing in your shop or marketplace.

## Compatibility

Every change is tested automatically with n8n 1 and with the latest version of n8n.

## Resources

- [Vehicle Imagery API documentation](https://vehicleimagery.com/documentation)
- [Interactive API reference](https://api.vehicleimagery.com/api/docs)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- Questions or problems: [contact us](https://vehicleimagery.com/contact) or [open an issue](https://github.com/vehicleimagery/n8n-nodes-vehicleimagery/issues)

## License

[MIT](./LICENSE.md)
