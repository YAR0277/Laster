import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({

  abortButton: {
    backgroundColor: '#B42318',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginTop: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },

  acceptButton: {
    marginTop: 20,
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F59E0B',
  },

  availabilityMessage: {
    marginTop: 16,
    textAlign: 'center',
    color: '#B8BCC4',
    fontSize: 14,
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '500',
  },

  navigationAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },

  navigationLink: {
    color: '#FFFFFF',
    fontWeight: '500',
    textDecorationLine: 'underline',
    fontSize: 14,
    lineHeight: 18,
    includeFontPadding: false,
  },
  
  nextStepsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  nextStepsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },

  sectionDivider: {
    height: 1,
    backgroundColor: '#6B7280',
    marginTop: 8,
    marginBottom: 14,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  status: {
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#454B55',
    fontSize: 15,
    color: '#FFA500',
    fontWeight: '500',
  },

  tripCard: {
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#454B55',
    backgroundColor: '#303641',
    marginBottom: 16,
  },

  tripID: {
    fontSize: 21,
    fontWeight: '500',
    color: '#F5F5F5',
    marginBottom: 20,
  },

  tripLabel: {
    fontWeight: '500',
    color: '#8F96A3',
  },

  tripText: {
    fontSize: 15,
    color: '#D8DCE3',
    marginBottom: 12,
  },
});
