import { withTiquo } from './tiquo-sdk.js';

// getProfileFields returns all customer-editable fields, including non-portal
// questions. Only render the agreed labels and use the returned IDs for writes.
const portalQuestions = [
	['Industry'], ['Pronouns'], ['Primary nationality'],
	['What should we call you?'], ['LinkedIn URL', 'LinkedIn'],
	['Instagram handle', 'Instagram'], ['Cities you visit']
];
const keyFor = label => String(label || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function additionalFields(fields) {
	const selected = [];
	for (const [name, ...aliases] of portalQuestions) {
		const keys = [name, ...aliases].map(keyFor);
		const matches = fields.filter(field => keys.includes(keyFor(field.name)));
		if (matches.length !== 1) continue;
		const field = matches[0];
		if (!field.id || field.type === 'compound') continue;
		selected.push({ ...field, name });
	}
	return selected;
}

// Tiquo member profile — independent of the Webflow animation lifecycle.
export function initTiquoProfile(scope = document) {
	const root = scope.querySelector('[data-aethos-profile]');
	if (!root?.hasAttribute('data-portal-slug') || root.dataset.apMounted) return;
	withTiquo(root, '[data-ap-status]', sdk => {
		const outlet = root.querySelector('[data-ap-extra]');
		const portalSlug = root.dataset.portalSlug.trim();
		const notice = root.querySelector('[data-ap-status]');
		const personal = root.querySelector('[data-ap-personal]');
		if (!personal || !notice || !outlet) return;
		const photo = personal.querySelector('[type=file]');
		const byField = name => personal.querySelector('[data-tiquo-profile="' + name + '"]');
		const title = byField('title');
		const other = byField('customTitle');
		if (!photo || !title || !other || !byField('phone') || !root.querySelector('[data-ap-phone]')) return;
		if ([...root.querySelectorAll('[data-tiquo-form]')].some(form => !form.querySelector('[data-tiquo-message]'))) return;
		root.dataset.apMounted = 'true';
		let revision = 0, current = null, dirty = null, saving = false;
		const node = (tag, cls, text) => {
			const el = document.createElement(tag);
			if (cls) el.className = cls;
			if (text != null) el.textContent = text;
			return el;
		};
		function portalLink(label) {
			const link = node('a','ap-link',label);
			link.href = 'https://portal.aethos.com/';
			link.target = '_blank';
			link.rel = 'noopener noreferrer';
			return link;
		}
		const fail = message => { throw new Error(message); };
		const radio = (name, text, checked) => {
			const label = node('label','ap-check');
			const input = node('input');
			Object.assign(input, { type:'radio', name, checked, required:true });
			label.append(input, text);
			return { label, input };
		};
		const control = (parent, label, type, value, options = [], required = false) => {
			const wrap = node('label');
			const select = ['select','multiselect'].includes(type);
			const input = node(select ? 'select' : 'input');
			if (select) {
				input.multiple = type === 'multiselect';
				if (!input.multiple) input.add(new Option('Select…',''));
				for (const option of options) {
					const val = String(option.value ?? option);
					input.add(new Option(option.label ?? val, val));
				}
				const chosen = [].concat(value ?? []).map(String);
				for (const v of chosen) {
					if (v && !Array.from(input.options).some(o => o.value === v)) input.add(new Option(v,v));
				}
				for (const o of input.options) o.selected = chosen.includes(o.value);
				if (input.multiple) input.size = Math.min(6,Math.max(3,options.length));
			} else {
				input.type = type;
				input.value = value ?? '';
				if (type === 'number') input.step = 'any';
			}
			input.required = !!required;
			wrap.append(node('span','ap-label',label + (required ? ' *' : '')), input);
			parent.append(wrap);
			return input;
		};

		// Tiquo refreshes bound fields after a save. Avoid clobbering a second open edit.
		function lock(form) {
			// The SDK repopulates profile forms on DOM mutations, including Webflow
			// updates elsewhere on the page. Keep its bound submit listener but
			// suspend automatic prefill until the current edit is saved or discarded.
			if (dirty && dirty !== form && dirty.matches('[data-ap-personal],[data-ap-preferences]')) {
				dirty.setAttribute('data-tiquo-form','profile');
			}
			if (form?.matches('[data-ap-personal],[data-ap-preferences]')) {
				form.removeAttribute('data-tiquo-form');
			}
			dirty = form;
			if (form) notice.textContent = '';
			for (const otherForm of root.querySelectorAll('form')) {
				if (form && otherForm !== form) otherForm.setAttribute('inert','');
				else otherForm.removeAttribute('inert');
			}
			const bar = root.querySelector('[data-ap-cancel]');
			if (form) form.append(bar);
			else root.append(bar);
			bar.hidden = !form;
		}
		const bar = node('div','ap-actions');
		bar.dataset.apCancel = '';
		bar.hidden = true;
		const discard = node('button',null,'Discard changes');
		discard.type = 'button';
		discard.onclick = () => { if (!saving) location.reload(); };
		bar.append(node('small',null,'Save or discard these changes before editing another section.'),discard);
		root.append(bar);
		function mark(e) {
			const form = e.target.closest('form');
			if (form && !dirty) lock(form);
			if (form === personal) {
				other.required = title.value === 'other';
				other.disabled = title.value !== 'other';
				photo.setCustomValidity(photo.files[0]?.size > 5*1024*1024 ? 'Choose an image up to 5 MB.' : '');
			}
		}
		root.addEventListener('input', mark);
		root.addEventListener('change', mark);
		root.addEventListener('submit', e => {
			if (!e.target.matches('[data-ap-personal],[data-ap-preferences]')) return;
			lock(e.target);
			saving = discard.disabled = true;
		},true);
		root.addEventListener('tiquo:profile-error', () => { saving = discard.disabled = false; });
		root.addEventListener('tiquo:profile-saved', e => {
			saving = discard.disabled = false;
			lock(null);
			if (e.target === personal) photo.value = '';
		});

		function section(heading, button) {
			const form = node('form','ap-section ap-stack');
			form.method = 'post';
			const content = node('div','ap-stack');
			const save = node('button',null,button);
			save.type = 'submit';
			const message = node('p','ap-note');
			message.setAttribute('role','status');
			const actions = node('div','ap-actions');
			actions.append(save,message);
			form.append(node('h3',null,heading),content,actions);
			outlet.append(form);
			if (dirty) form.setAttribute('inert','');
			const owner = current;
			form.onsubmit = async event => {
				event.preventDefault();
				if (saving || current !== owner || !form.isConnected) return;
				try {
					const patch = form.readPatch();
					if (!patch) { message.textContent = 'No changes to save.'; lock(null); return; }
					lock(form);
					saving = discard.disabled = save.disabled = true;
					message.textContent = 'Saving…';
					form.setAttribute('inert','');
					await sdk.updateProfile(patch);
					if (current === owner) {
						lock(null);
						notice.textContent = heading + ' saved.';
					}
				} catch (error) {
					message.textContent = error.message || 'Could not save. Please try again.';
				} finally {
					form.removeAttribute('inert');
					saving = discard.disabled = save.disabled = false;
				}
			};
			return { form, content, actions, save };
		}

		function collection(key, heading, singular, records, requiredID = false) {
			const address = key === 'addresses', phone = key === 'phones';
			const box = section(heading,'Save ' + heading.toLowerCase());
			const rows = [];
			const add = node('button',null,'Add ' + singular);
			add.type = 'button';
			if (phone || address) box.actions.prepend(add);
			else {
				box.content.append(node('small',null,'To verify another email address, open Profile in the Aethos portal.'));
				box.actions.prepend(portalLink('Add email in portal'));
			}
			const countries = phone ? sdk.phoneNumberField.getCountries().map(c => ({value:c.code,label:c.name+' '+c.dialCode})) : [];
			let changed = false;
			const update = () => {
				add.disabled = rows.length >= (address ? 10 : 100);
				if (!changed && !rows.length) box.save.disabled = true;
				else box.save.disabled = false;
				if (rows.length && !rows.some(r => r.primary.checked)) rows[0].primary.checked = true;
			};
			function insert(record = {}) {
				const row = node('fieldset','ap-stack');
				const legend = node('legend',null,singular[0].toUpperCase()+singular.slice(1));
				const grid = node('div','ap-grid');
				const inputs = {};
				const field = (k,label,type='text',choices=[],required=false) => {
					inputs[k] = control(grid,label,type,record[k],choices,required);
				};
				const primary = radio('ap-'+key, address?'Default address':'Primary '+singular, !!record[address?'isDefault':'isPrimary']);
				if (address) {
					record = {type:'both',...record};
					field('type','Use for','select',[{value:'both',label:'Billing and shipping'},{value:'billing',label:'Billing'},{value:'shipping',label:'Shipping'}],true);
					field('label','Label');
					field('company','Company');
					field('addressLine1','Address line 1','text',[],true);
					field('addressLine2','Address line 2');
					field('city','City','text',[],true);
					field('state','State or region');
					field('postalCode','Postcode','text',[],true);
					field('country','Country','text',[],true);
				} else if (phone) {
					field('countryCode','Phone country','select',countries);
					field('number','Phone number','tel',[],true);
				} else {
					field('address','Email','email',[],true);
					inputs.address.readOnly = true;
				}
				const buttons = node('div','ap-actions');
				buttons.append(primary.label);
				const entry = {record,inputs,primary:primary.input};
				if (phone || address) {
					const remove = node('button',null,'Remove '+singular);
					remove.type = 'button';
					remove.onclick = () => {
						rows.splice(rows.indexOf(entry),1);
						row.remove();
						changed = true;
						lock(box.form);
						update();
					};
					buttons.append(remove);
				}
				rows.push(entry);
				row.append(legend,grid,buttons);
				box.content.append(row);
			}
			for (const item of records) insert(item);
			add.onclick = () => {
				insert(); update(); changed = true; lock(box.form);
				box.content.lastChild.querySelector('input,select').focus();
			};
			update();
			box.form.readPatch = () => {
				if (requiredID && records.some(r=>!r.id)) fail('A saved address is missing its ID. Reload before editing.');
				const payload = rows.map(({inputs,record,primary},i) => {
					const data = {};
					for (const [k,input] of Object.entries(inputs)) data[k]=input.value.trim();
					if (address) {
						if (record.id) data.id=record.id;
						data.isDefault=primary.checked;
					} else {
						data.order=record.order ?? i;
						data.isPrimary=primary.checked;
						if (phone && !data.countryCode) {
							delete data.countryCode;
							if (!/^\+|^00/.test(data.number)) fail('Choose a country or include the international calling code.');
						}
					}
					return data;
				});
				if (phone && changed) payload.forEach((p,i)=>p.order=i);
				return address ? {portalSlug,addresses:payload} : {[key]:payload};
			};
		}

		function parameter(container,field,value) {
			const type = field.type;
			if (type === 'multiselect' && typeof value === 'string') value = value ? JSON.parse(value) : [];
			const selected = [].concat(value ?? []);
			let options = (field.options || []).filter(o=>!o.archived || selected.includes(o.value));
			if (type === 'boolean') options = [{value:'true',label:'Yes'},{value:'false',label:'No'}];
			if (type === 'datetime' && value) {
				const d = new Date(value);
				value = new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,19);
			}
			const input = control(container,field.name,({boolean:'select',datetime:'datetime-local'})[type] || type,value,options,field.required);
			if (field.description) input.parentElement.append(node('small',null,field.description));
			if (field.validation) {
				for (const attr of ['pattern','min','max']) if (field.validation[attr]!=null) input[attr]=field.validation[attr];
			}
			if (type==='datetime') input.step='1';
			return () => {
				if (input.multiple) return Array.from(input.selectedOptions,o=>o.value);
				if (!input.value) return '';
				if (type==='boolean') return input.value==='true';
				if (type==='number') return input.valueAsNumber;
				if (type==='datetime') return new Date(input.value).toISOString();
				return input.value;
			};
		}

		async function display(session) {
			const version = ++revision;
			const c = session?.customer;
			const owner = session ? (c?.id || session.user?.id || c?.email || 'new') : null;
			if (current !== owner) {
				lock(null);
				notice.textContent = '';
				for (const form of root.querySelectorAll('[data-tiquo-form]')) {
					// On first login the SDK may already have populated these fields.
					if (current !== null) form.reset();
					form.querySelector('[data-tiquo-message]').textContent = '';
				}
				current = owner;
			}
			if (dirty && !saving) return;
			if (dirty && saving) lock(null);
			outlet.replaceChildren();
			if (!session) return;
			other.disabled = other.required = false;
			const phoneFallback = root.querySelector('[data-ap-phone]');
			phoneFallback.hidden = byField('phone').disabled = !!c;
			if (!c) {
				outlet.append(node('p','ap-note','Save your name first to finish creating your profile.'));
				return;
			}
			const emails = c.emails?.length ? c.emails : c.email ? [{address:c.email,isPrimary:true}] : [];
			collection('emails','Email addresses','email',emails);
			const phones = c.phones?.length ? c.phones : c.phone ? [{number:c.phone,isPrimary:true}] : [];
			collection('phones','Phone numbers','phone',phones);
			if (portalSlug) {
				collection('addresses','Addresses','address',c.addresses || [],true);
				const tax = section('Tax details','Save tax ID');
				const id = control(tax.content,'Personal tax ID','text',c.taxId);
				tax.form.readPatch = () => ({ portalSlug, taxId:id.value.trim() });
			} else {
				const group = node('div','ap-section ap-stack');
				group.append(node('h3',null,'Tax ID'), node('p',null,c.taxId || 'No tax ID added.'));
				group.append(node('h3',null,'Addresses'));
				for (const a of c.addresses||[]) group.append(node('p',null,[a.label,a.company,a.addressLine1,a.addressLine2,a.city,a.state,a.postalCode,a.country].filter(Boolean).join(', ')));
				if (!c.addresses?.length) group.append(node('p',null,'No addresses added.'));
				group.append(portalLink('Manage addresses and tax ID in portal'));
				outlet.append(group);
			}
			try {
				const result = await sdk.getProfileFields();
				const fields = additionalFields(result.fields || []);
				if (version !== revision || !fields?.length) return;
				const box = section('Additional information','Save additional information');
				box.form.dataset.customFields = '';
				const grid = node('div','ap-grid');
				box.content.append(grid);
				const reads = fields.map(f=>{
					const read = parameter(grid,f,f.value ?? f.defaultValue);
					return {id:f.id,read,initial:JSON.stringify(read())};
				});
				box.form.readPatch = () => {
					const changes = Object.create(null);
					for (const field of reads) {
						const value = field.read();
						if (JSON.stringify(value)!==field.initial) changes[field.id]=value;
					}
					if (!Object.keys(changes).length) return null;
					return portalSlug ? {portalSlug, profileParameters:changes} : {profileParameters:changes};
				};
			} catch {
				if (version === revision) {
					outlet.querySelector('[data-custom-fields]')?.remove();
					outlet.append(node('p','ap-note','Additional profile fields could not be loaded. Please refresh and try again.'));
				}
			}
		}
		sdk.onAuthStateChange(display);
	});
}
