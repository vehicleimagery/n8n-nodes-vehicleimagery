import type { IDataObject } from 'n8n-workflow';

/** Drop fields the API did not send, so the output has no empty columns. */
function withoutUndefined(data: IDataObject): IDataObject {
	return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
}

export function simplifyImage(image: IDataObject): IDataObject {
	const settings = (image.settings ?? {}) as IDataObject;

	return withoutUndefined({
		image_url: image.image_url,
		id: image.id,
		brand: image.brand,
		model: image.model,
		year: image.year,
		variant: image.variant,
		trim: image.trim,
		view: image.view,
		color: settings.color,
		errornotes: image.errornotes,
	});
}

export function simplifyVehicle(vehicle: IDataObject): IDataObject {
	const views = (vehicle.views ?? {}) as IDataObject;

	return withoutUndefined({
		id: vehicle.id,
		brand: vehicle.brand,
		model: vehicle.model,
		year: vehicle.year,
		variant: vehicle.variant,
		trim: vehicle.trim,
		views: Object.keys(views).filter((view) => views[view]),
		colors: vehicle.colors,
		features: vehicle.features,
	});
}

/** Result of a VIN or licence plate lookup. */
export function simplifyLookup(lookup: IDataObject): IDataObject {
	const match = (lookup.vehicle ?? {}) as IDataObject;

	return withoutUndefined({
		plate: lookup.plate,
		vin: lookup.vin,
		make: lookup.make,
		model: lookup.model,
		year: lookup.year,
		body: lookup.body,
		vehicle_id: match.id,
		confidence: match.confidence,
		color: match.color,
		images: match.images,
	});
}
