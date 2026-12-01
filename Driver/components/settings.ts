import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({

  infoRow: {
    minHeight: 60,
    justifyContent: 'center',
  },

  infoContent: {
    flex: 1,
  },

  infoLabel: {
    fontSize: 12,
    color: '#8F96A3',
    marginBottom: 4,
  },

  infoValue: {
    fontSize: 16,
    color: '#F5F5F5',
  },

  pageHeader: {
    marginTop: 20,
    marginBottom: 25,
  },

  pageTitle: {
    fontSize: 30,
    fontWeight: '500',
    color: '#F5F5F5',
  },

  pageSubtitle: {
    fontSize: 15,
    color: '#8F96A3',
    marginTop: 4,
  },

  radiusInput: {
    flex: 1,
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#596273',
    borderRadius: 8,
    paddingHorizontal: 14,
    color: '#F5F5F5',
    fontSize: 18,
    backgroundColor: '#252B34',
  },

  radiusUnit: {
    fontSize: 16,
    color: '#F5F5F5',
  },

  saveButton: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },

  saveButtonDisabled: {
    opacity: 0.6,
  },

  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  section: {
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#454B55',
    backgroundColor: '#303641',
    marginBottom: 20,
  },

  sectionTitle: {
    fontSize: 21,
    fontWeight: '500',
    color: '#F5F5F5',
    marginBottom: 18,
  },

  separator: {
    height: 1,
    backgroundColor: '#454B55',
    marginVertical: 8,
  },

  settingDescription: {
    color: '#8F96A3',
    fontSize: 13,
    marginTop: 10,
    marginBottom: 16,
  },

  tripSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
  },

  websiteRow: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
  },

});