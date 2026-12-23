import taxonomy from '../contracts/taxonomy.json';

export const labels = taxonomy.entity_labels;
export const names = {
  'Name:Patient': 'Naam patiënt', 'Name:Caregiver': 'Naam zorgverlener', 'Name:Other': 'Andere naam',
  'ID:Patient': 'Patiëntnummer', 'ID:Caregiver': 'Nummer zorgverlener',
  Age_Birthdate: 'Leeftijd of geboortedatum', Date: 'Datum', Contactdetails: 'Contactgegevens',
  'Address_Location:Patient': 'Adres patiënt', 'Address_Location:Caregiver': 'Adres zorgverlener',
  'Address_Location:Other': 'Andere locatie', 'Organization:Healthcare': 'Zorginstelling',
  'Organization:Other': 'Andere organisatie', Profession: 'Beroep', Anonymize_Other: 'Overig',
};
export function color(label) {
  return ({
    Name: '#007e83', ID: '#7540c1', Date: '#b04d0b', Age_Birthdate: '#bd4c23',
    Contactdetails: '#2367b5', Address_Location: '#3056af', Organization: '#426f10',
  })[label.split(':')[0]] ?? '#9f367c';
}
